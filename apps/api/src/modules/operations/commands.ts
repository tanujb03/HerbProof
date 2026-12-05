// Operation commands (SDD §12.4, §13.1): merge, split, process. Row-locked (R1), exact (R2),
// usable inputs only (R6). ReadCommitted + FOR UPDATE on every lot written: a waiting transaction
// re-reads the committed quantity instead of aborting (Serializable would turn waits into retries). The quantity rules are the pure ledger functions in ledger.ts.
import {
  OperationMergeInput,
  OperationProcessInput,
  OperationResultDTO,
  OperationSplitInput,
  checkBalance,
  gramsToKgString,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';

import { planMerge, planProcess, planSplit } from './ledger.js';
import { applyPlan, auditOperation, lockLots } from './service.js';

import type { Preview } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

const kg = (g: bigint) => `${gramsToKgString(g)} kg`;

async function codesOf(tx: Tx, ids: string[]): Promise<Map<string, string>> {
  const rows = await tx.lot.findMany({
    where: { id: { in: ids } },
    select: { id: true, code: true, qtyG: true },
  });
  return new Map(rows.map((r) => [r.id, `${r.code ?? r.id} (${kg(r.qtyG)})`]));
}

function balanceLine(inputs: bigint[], outputs: bigint[], losses: bigint[]) {
  const b = checkBalance({ inputs, outputs, losses });
  return {
    label: 'Balance',
    value: `${kg(b.inG)} = ${kg(b.outG)} + ${kg(b.lossG)} loss ${b.ok ? '✓' : `✗ (off by ${b.diffG.toString()} g)`}`,
  };
}

export const operationMerge = defineCommand({
  name: 'operation.merge',
  tier: 'WRITE',
  roles: roles('merge'),
  input: OperationMergeInput,
  output: OperationResultDTO,
  describe: {
    en: 'Merge two or more whole lots of the same material and form into one new lot',
    hi: 'एक ही सामग्री और रूप के दो या अधिक पूरे लॉट को एक नए लॉट में मिलाएँ',
    mr: 'एकाच साहित्य व स्वरूपाचे दोन किंवा अधिक पूर्ण लॉट एका नव्या लॉटमध्ये एकत्र करा',
  },
  criticalFields: ['lotIds'],
  codes: () => ({ OP: 1, LOT: 1 }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const labels = await codesOf(tx, input.lotIds);
    return {
      title: `Merge ${String(input.lotIds.length)} lots`,
      lines: input.lotIds.map((id, i) => ({
        label: `Input ${String(i + 1)}`,
        value: labels.get(id) ?? id,
      })),
      effects: ['The inputs become DEPLETED', 'One new lot with the combined quantity'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const lots = await lockLots(tx, ctx, input.lotIds);
    const inputs = input.lotIds.map((id) => lots.get(id)).filter((l) => l !== undefined);
    const plan = planMerge(ctx.orgId, inputs);
    const first = inputs[0];
    if (!first) throw new AppError('E_VALIDATION');
    return applyPlan(tx, {
      ctx,
      codes,
      type: 'MERGE',
      plan,
      lots,
      output: { materialId: first.materialId, form: first.form },
      notes: input.notes,
    });
  },
  audit: (_input, out) => auditOperation(out),
  copilot: { expose: true },
});

export const operationSplit = defineCommand({
  name: 'operation.split',
  tier: 'WRITE',
  roles: roles('split'),
  input: OperationSplitInput,
  output: OperationResultDTO,
  describe: {
    en: 'Split part of a lot into one or more new lots; the rest stays in the original',
    hi: 'लॉट के हिस्से को एक या अधिक नए लॉट में बाँटें; बाक़ी मूल लॉट में रहता है',
    mr: 'लॉटचा भाग एक किंवा अधिक नव्या लॉटमध्ये विभागा; उरलेले मूळ लॉटमध्ये राहते',
  },
  criticalFields: ['lotId', 'outputsKg'],
  codes: (input) => ({ OP: 1, LOT: input.outputsKg.length }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const labels = await codesOf(tx, [input.lotId]);
    const taken = input.outputsKg.reduce((a, g) => a + g, 0n);
    return {
      title: 'Split lot',
      lines: [
        { label: 'Input', value: labels.get(input.lotId) ?? input.lotId },
        ...input.outputsKg.map((g, i) => ({ label: `Output ${String(i + 1)}`, value: kg(g) })),
        { label: 'Taken from input', value: kg(taken) },
      ],
      effects: [
        `${String(input.outputsKg.length)} new lot(s)`,
        'The remainder stays in the input lot',
      ],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const lots = await lockLots(tx, ctx, [input.lotId]);
    const lot = lots.get(input.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    const plan = planSplit(ctx.orgId, lot, input.outputsKg);
    return applyPlan(tx, {
      ctx,
      codes,
      type: 'SPLIT',
      plan,
      lots,
      output: { materialId: lot.materialId, form: lot.form },
      notes: input.notes,
    });
  },
  audit: (_input, out) => auditOperation(out),
  copilot: { expose: true },
});

export const operationProcess = defineCommand({
  name: 'operation.process',
  tier: 'WRITE',
  roles: roles('process'),
  input: OperationProcessInput,
  output: OperationResultDTO,
  describe: {
    en: 'Process lots (clean, dry, grind…) into one output lot, recording losses exactly',
    hi: 'लॉट को प्रोसेस करें (सफ़ाई, सुखाना, पीसना…) और नुक़सान ठीक-ठीक दर्ज करें',
    mr: 'लॉटवर प्रक्रिया करा (स्वच्छता, वाळवणे, दळणे…) आणि तूट अचूक नोंदवा',
  },
  criticalFields: ['inputs', 'outputKg', 'losses'],
  codes: () => ({ OP: 1, LOT: 1 }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const labels = await codesOf(
      tx,
      input.inputs.map((i) => i.lotId),
    );
    return {
      title: `Process: ${input.steps.join(' → ')}`,
      lines: [
        ...input.inputs.map((i) => ({
          label: labels.get(i.lotId) ?? i.lotId,
          value: `take ${kg(i.qtyKg)}`,
        })),
        { label: `Output (${input.outputForm})`, value: kg(input.outputKg) },
        ...input.losses.map((l) => ({ label: `Loss: ${l.category}`, value: kg(l.qtyKg) })),
        balanceLine(
          input.inputs.map((i) => i.qtyKg),
          [input.outputKg],
          input.losses.map((l) => l.qtyKg),
        ),
      ],
      effects: ['One new output lot', 'Inputs reduced by what was taken (DEPLETED at zero)'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const lots = await lockLots(
      tx,
      ctx,
      input.inputs.map((i) => i.lotId),
    );
    const inputs = input.inputs.map((i) => {
      const lot = lots.get(i.lotId);
      if (!lot) throw new AppError('E_NOT_FOUND');
      return { lot, takeG: i.qtyKg };
    });
    const materials = new Set(inputs.map((i) => i.lot.materialId));
    if (materials.size !== 1) {
      throw new AppError('E_VALIDATION', {
        message: 'All inputs of a process must be the same material.',
      });
    }
    const plan = planProcess(
      ctx.orgId,
      inputs,
      input.outputKg,
      input.losses.map((l) => ({
        category: l.category,
        qtyG: l.qtyKg,
        ...(l.note && { note: l.note }),
      })),
    );
    return applyPlan(tx, {
      ctx,
      codes,
      type: 'PROCESS',
      plan,
      lots,
      output: { materialId: inputs[0]?.lot.materialId ?? '', form: input.outputForm },
      processSteps: input.steps,
      params: { outputForm: input.outputForm },
      notes: input.notes,
    });
  },
  audit: (_input, out) => auditOperation(out),
  copilot: { expose: true },
});
