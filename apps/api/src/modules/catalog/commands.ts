// Catalog commands (SDD §12.4): materials, specs, spec versions.
import { v7 as uuidv7 } from 'uuid';

import {
  MaterialCreateInput,
  MaterialDTO,
  SpecCreateInput,
  SpecDTO,
  SpecVersionApproveInput,
  SpecVersionCreateDraftInput,
  SpecVersionDTO,
  SpecVersionRef,
  SpecVersionUpdateDraftInput,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';

import {
  isUniqueViolation,
  loadOwnSpec,
  loadOwnVersion,
  toMaterialDTO,
  toVersionDTO,
  versionInclude,
} from './service.js';

const CATALOG = roles('catalog'); // ORG_ADMIN, QA_MANAGER
const QA = roles('qa');

// ───────────── Materials (global catalog) ─────────────

export const materialCreate = defineCommand({
  name: 'material.create',
  tier: 'WRITE',
  roles: CATALOG,
  input: MaterialCreateInput,
  output: MaterialDTO,
  describe: {
    en: 'Add a material (botanical name + plant part) to the shared catalog',
    hi: 'साझा सूची में एक सामग्री (वानस्पतिक नाम + पौधे का भाग) जोड़ें',
    mr: 'सामायिक यादीत एक साहित्य (वनस्पती नाव + वनस्पतीचा भाग) जोडा',
  },
  criticalFields: ['botanicalName', 'plantPart'],
  handler: async (ctx, input, tx) => {
    // Open item 5 (P48): the catalog is shared by every org, so the public sandbox can't add to it;
    // it uses the seeded, name-verified materials (SDD §23).
    if (ctx.isSandbox) {
      throw new AppError('E_FORBIDDEN', {
        message: 'The sandbox uses the shared catalog; materials can’t be added here.',
      });
    }
    try {
      const m = await tx.material.create({
        data: {
          id: uuidv7(),
          botanicalName: input.botanicalName,
          commonNames: input.commonNames,
          regionalNames: input.regionalNames,
          plantPart: input.plantPart,
          createdByOrg: ctx.orgId,
        },
      });
      return toMaterialDTO(m);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new AppError('E_ALREADY_EXISTS', {
          message: 'This material and plant part are already in the catalog.',
          field: 'botanicalName',
        });
      }
      throw err;
    }
  },
  audit: (_input, out) => [{ entityType: 'MATERIAL', entityId: out.id, after: out }],
  copilot: { expose: true },
});

// ───────────── Specs ─────────────

export const specCreate = defineCommand({
  name: 'spec.create',
  tier: 'WRITE',
  roles: CATALOG,
  input: SpecCreateInput,
  output: SpecDTO,
  describe: {
    en: 'Create a specification for a material and form',
    hi: 'किसी सामग्री और रूप के लिए विनिर्देश बनाएँ',
    mr: 'साहित्य आणि स्वरूपासाठी विनिर्देश तयार करा',
  },
  criticalFields: ['materialId', 'form', 'name'],
  handler: async (ctx, input, tx) => {
    const material = await tx.material.findUnique({ where: { id: input.materialId } });
    if (!material)
      throw new AppError('E_NOT_FOUND', { message: 'Material not found.', field: 'materialId' });
    const spec = await tx.spec.create({
      data: {
        id: uuidv7(),
        orgId: ctx.orgId,
        materialId: input.materialId,
        form: input.form,
        name: input.name,
      },
    });
    return {
      id: spec.id,
      orgId: spec.orgId,
      material: {
        id: material.id,
        botanicalName: material.botanicalName,
        plantPart: material.plantPart,
      },
      form: spec.form,
      name: spec.name,
      createdAt: spec.createdAt.toISOString(),
    };
  },
  audit: (_input, out) => [{ entityType: 'SPEC', entityId: out.id, after: out }],
  copilot: { expose: true },
});

// ───────────── Spec versions ─────────────

export const specVersionCreateDraft = defineCommand({
  name: 'specVersion.createDraft',
  tier: 'DRAFT',
  roles: CATALOG,
  input: SpecVersionCreateDraftInput,
  output: SpecVersionDTO,
  describe: {
    en: 'Start a new draft version of a spec (copies the latest parameters)',
    hi: 'विनिर्देश का नया ड्राफ़्ट संस्करण शुरू करें (पिछले पैरामीटर कॉपी होते हैं)',
    mr: 'विनिर्देशाची नवी मसुदा आवृत्ती सुरू करा (शेवटचे पॅरामीटर कॉपी होतात)',
  },
  handler: async (ctx, input, tx) => {
    await loadOwnSpec(tx, ctx.orgId, input.specId);
    const versions = await tx.specVersion.findMany({
      where: { specId: input.specId },
      orderBy: { version: 'desc' },
      include: versionInclude,
    });
    if (versions.some((v) => v.status === 'DRAFT')) {
      throw new AppError('E_ALREADY_EXISTS', { message: 'This spec already has a draft version.' });
    }
    const latest = versions[0];
    const created = await tx.specVersion.create({
      data: {
        id: uuidv7(),
        specId: input.specId,
        version: (latest?.version ?? 0) + 1,
        status: 'DRAFT',
        sourceRef: input.sourceRef ?? latest?.sourceRef ?? null,
        notes: input.notes ?? null,
        parameters: {
          create: (latest?.parameters ?? []).map((p) => ({
            id: uuidv7(),
            code: p.code,
            name: p.name,
            unit: p.unit,
            method: p.method,
            limitType: p.limitType,
            min: p.min,
            max: p.max,
            requirement: p.requirement,
            displayOrder: p.displayOrder,
          })),
        },
      },
      include: versionInclude,
    });
    return toVersionDTO(created);
  },
  audit: (_input, out) => [{ entityType: 'SPEC_VERSION', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const specVersionUpdateDraft = defineCommand({
  name: 'specVersion.updateDraft',
  tier: 'DRAFT',
  roles: CATALOG,
  input: SpecVersionUpdateDraftInput,
  output: SpecVersionDTO.extend({ before: SpecVersionDTO }),
  describe: {
    en: "Edit a draft spec version's parameters and notes",
    hi: 'ड्राफ़्ट विनिर्देश संस्करण के पैरामीटर और नोट्स संपादित करें',
    mr: 'मसुदा विनिर्देश आवृत्तीचे पॅरामीटर आणि नोंदी संपादित करा',
  },
  handler: async (ctx, input, tx) => {
    const current = await loadOwnVersion(tx, ctx.orgId, input.specVersionId);
    if (current.status !== 'DRAFT') {
      throw new AppError('E_CONFLICT_VERSION', { message: 'Only a DRAFT version can be edited.' });
    }
    // Optimistic concurrency (SDD §9.1): the conditional update fails if someone saved first.
    const bumped = await tx.specVersion.updateMany({
      where: { id: current.id, rowVersion: input.expectedRowVersion, status: 'DRAFT' },
      data: {
        rowVersion: { increment: 1 },
        ...(input.sourceRef !== undefined && { sourceRef: input.sourceRef }),
        ...(input.notes !== undefined && { notes: input.notes }),
        ...(input.effectiveFrom !== undefined && {
          effectiveFrom: input.effectiveFrom ? new Date(`${input.effectiveFrom}T00:00:00Z`) : null,
        }),
      },
    });
    if (bumped.count === 0) {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'This draft was changed by someone else. Reload it and try again.',
      });
    }
    // The parameter list is replaced wholesale; order = display order.
    await tx.specParameter.deleteMany({ where: { specVersionId: current.id } });
    await tx.specParameter.createMany({
      data: input.parameters.map((p, i) => ({
        id: uuidv7(),
        specVersionId: current.id,
        code: p.code,
        name: p.name,
        unit: p.unit,
        method: p.method,
        limitType: p.limitType,
        min: p.min,
        max: p.max,
        requirement: p.requirement,
        displayOrder: i + 1,
      })),
    });
    const after = await tx.specVersion.findUniqueOrThrow({
      where: { id: current.id },
      include: versionInclude,
    });
    return { ...toVersionDTO(after), before: toVersionDTO(current) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'SPEC_VERSION', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

export const specVersionApprove = defineCommand({
  name: 'specVersion.approve',
  tier: 'RESERVED',
  roles: QA,
  input: SpecVersionApproveInput,
  output: SpecVersionDTO.extend({ retired: SpecVersionDTO.nullable() }),
  describe: {
    en: 'Approve a draft spec version (retires the previously approved one). Human only.',
    hi: 'ड्राफ़्ट विनिर्देश संस्करण स्वीकृत करें (पिछला स्वीकृत संस्करण सेवानिवृत्त होता है)। केवल मनुष्य।',
    mr: 'मसुदा विनिर्देश आवृत्ती मंजूर करा (आधीची मंजूर आवृत्ती निवृत्त होते). फक्त मनुष्य.',
  },
  criticalFields: ['specVersionId'],
  handler: async (ctx, input, tx) => {
    const draft = await loadOwnVersion(tx, ctx.orgId, input.specVersionId);
    if (draft.status !== 'DRAFT') {
      throw new AppError('E_CONFLICT_VERSION', {
        message: `Only a DRAFT can be approved (this one is ${draft.status}).`,
      });
    }
    if (!draft.parameters.some((p) => p.requirement === 'REQUIRED')) {
      throw new AppError('E_VALIDATION', {
        message: 'An approved spec needs at least one REQUIRED parameter.',
      });
    }

    const conflict = () =>
      new AppError('E_CONFLICT_VERSION', {
        message: 'This spec was approved by someone else at the same time. Reload and try again.',
      });

    // Every state change is conditional on the state we read, so a concurrent approval of the
    // same draft (which would wait on the row lock and then re-apply) fails instead of doubling up.
    const previous = await tx.specVersion.findFirst({
      where: { specId: draft.specId, status: 'APPROVED' },
      select: { id: true },
    });
    if (previous) {
      const r = await tx.specVersion.updateMany({
        where: { id: previous.id, status: 'APPROVED' },
        data: { status: 'RETIRED', rowVersion: { increment: 1 } },
      });
      if (r.count === 0) throw conflict();
    }

    try {
      const a = await tx.specVersion.updateMany({
        where: { id: draft.id, status: 'DRAFT' },
        data: {
          status: 'APPROVED',
          approvedBy: ctx.user.id,
          approvedAt: new Date(),
          effectiveFrom: input.effectiveFrom
            ? new Date(`${input.effectiveFrom}T00:00:00Z`)
            : (draft.effectiveFrom ?? new Date(new Date().toISOString().slice(0, 10))),
          rowVersion: { increment: 1 },
        },
      });
      if (a.count === 0) throw conflict();
    } catch (err) {
      // Two different drafts approved at once: one APPROVED per spec (partial unique index).
      if (isUniqueViolation(err)) throw conflict();
      throw err;
    }

    const approved = await tx.specVersion.findUniqueOrThrow({
      where: { id: draft.id },
      include: versionInclude,
    });
    const retired = previous
      ? await tx.specVersion.findUniqueOrThrow({
          where: { id: previous.id },
          include: versionInclude,
        })
      : null;
    return { ...toVersionDTO(approved), retired: retired ? toVersionDTO(retired) : null };
  },
  audit: (_input, out) => {
    const { retired, ...approved } = out;
    return [
      { entityType: 'SPEC_VERSION', entityId: approved.id, after: approved },
      ...(retired ? [{ entityType: 'SPEC_VERSION', entityId: retired.id, after: retired }] : []),
    ];
  },
  copilot: { expose: true }, // exposed as prepare_specVersion_approve only (R11)
});

export const specVersionRetire = defineCommand({
  name: 'specVersion.retire',
  tier: 'WRITE',
  roles: QA,
  input: SpecVersionRef,
  output: SpecVersionDTO,
  describe: {
    en: 'Retire an approved spec version',
    hi: 'स्वीकृत विनिर्देश संस्करण सेवानिवृत्त करें',
    mr: 'मंजूर विनिर्देश आवृत्ती निवृत्त करा',
  },
  criticalFields: ['specVersionId'],
  handler: async (ctx, input, tx) => {
    const v = await loadOwnVersion(tx, ctx.orgId, input.specVersionId);
    if (v.status !== 'APPROVED') {
      throw new AppError('E_CONFLICT_VERSION', {
        message: `Only an APPROVED version can be retired (this one is ${v.status}).`,
      });
    }
    const r = await tx.specVersion.updateMany({
      where: { id: v.id, status: 'APPROVED' },
      data: { status: 'RETIRED', rowVersion: { increment: 1 } },
    });
    if (r.count === 0) {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'This version changed meanwhile. Reload and try again.',
      });
    }
    return toVersionDTO(
      await tx.specVersion.findUniqueOrThrow({ where: { id: v.id }, include: versionInclude }),
    );
  },
  audit: (_input, out) => [{ entityType: 'SPEC_VERSION', entityId: out.id, after: out }],
  copilot: { expose: true },
});
