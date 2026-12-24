// Typed names for every query and command (P54). Input/output types come from the same zod schemas
// the API validates with (@herbproof/shared), so a renamed field breaks the web build, not production.
// Evidence upload/supersede are multipart and go through their own helper, not apiCommand.
import type * as S from '@herbproof/shared';
import type { z } from 'zod';

type In<T extends z.ZodType> = z.input<T>;
type Out<T extends z.ZodType> = z.output<T>;
type IO<I extends z.ZodType, O extends z.ZodType> = { input: In<I>; output: Out<O> };
type IOx<I extends z.ZodType, O> = { input: In<I>; output: O };
type Empty = Record<string, never>;

export interface Queries {
  me: { input: Empty; output: Out<typeof S.MeOutput> };
  'mywork.queue': { input: Empty; output: Out<typeof S.MyWorkDTO> };
  'lot.list': IO<typeof S.LotListInput, typeof S.LotListOutput>;
  'lot.records': IO<typeof S.LotRecordsInput, typeof S.LotRecordsOutput>;
  'lot.summary': { input: Empty; output: Out<typeof S.LotSummaryOutput> };
  'lot.get': IO<typeof S.LotGetInput, typeof S.LotDetailDTO>;
  'lot.history': IO<typeof S.LotHistoryInput, typeof S.LotHistoryOutput>;
  'lineage.trace': IO<typeof S.LineageTraceInput, typeof S.LineageTraceDTO>;
  'lineage.recallImpact': IO<typeof S.RecallImpactInput, typeof S.RecallImpactDTO>;
  'transfer.list': IO<typeof S.TransferListInput, typeof S.TransferListOutput>;
  'transfer.get': IO<typeof S.TransferGetInput, typeof S.TransferDTO>;
  'transfer.summary': { input: Empty; output: Out<typeof S.TransferSummaryOutput> };
  'sample.list': IO<typeof S.SampleListInput, typeof S.SampleListOutput>;
  'sample.summary': { input: Empty; output: Out<typeof S.SampleSummaryOutput> };
  'testOrder.list': IO<typeof S.TestOrderListInput, typeof S.TestOrderListOutput>;
  'testOrder.summary': IO<typeof S.TestOrderSummaryInput, typeof S.TestOrderSummaryOutput>;
  'testOrder.get': IO<typeof S.TestOrderGetInput, typeof S.TestOrderDTO>;
  'resultSet.get': IO<typeof S.ResultSetGetInput, typeof S.ResultSetDTO>;
  'resultSet.evaluate': IO<typeof S.ResultSetEvaluateInput, typeof S.EvaluationDTO>;
  'qa.list': IO<typeof S.QaListInput, typeof S.QaListOutput>;
  'qa.dossier': IO<typeof S.QaReviewRef, typeof S.DossierDTO>;
  'qa.queue': IO<typeof S.QaQueueInput, typeof S.QaQueueOutput>;
  'audit.list': IO<typeof S.AuditListInput, typeof S.AuditListOutput>;
  'qa.summary': { input: Empty; output: Out<typeof S.QaSummaryOutput> };
  'material.search': IO<typeof S.MaterialSearchInput, typeof S.MaterialSearchOutput>;
  'material.usage': { input: Empty; output: Out<typeof S.MaterialUsageOutput> };
  'spec.list': IO<typeof S.SpecListInput, typeof S.SpecListOutput>;
  'spec.get': IO<typeof S.SpecGetInput, typeof S.SpecWithVersionsDTO>;
  'spec.compare': IO<typeof S.SpecCompareInput, typeof S.SpecCompareOutput>;
  'site.list': { input: Empty; output: Out<typeof S.SiteListOutput> };
  'notification.list': IO<typeof S.NotificationListInput, typeof S.NotificationListOutput>;
  'org.members': { input: Empty; output: Out<typeof S.OrgMembersOutput> };
  'partner.list': { input: Empty; output: Out<typeof S.PartnerListOutput> };
  'storage.usage': { input: Empty; output: Out<typeof S.StorageUsageDTO> };
  'evidence.list': IO<typeof S.EvidenceListInput, typeof S.EvidenceListOutput>;
  'sandbox.storyProgress': IO<typeof S.StoryProgressInput, typeof S.StoryProgressDTO>;
}

type LotDTO = Out<typeof S.LotDTO>;
type SpecVersionDTO = Out<typeof S.SpecVersionDTO>;
type OrgDTO = Out<typeof S.OrgDTO>;
type MembershipDTO = Out<typeof S.MembershipDTO>;
type SiteDTO = Out<typeof S.SiteDTO>;

export interface Commands {
  'lot.createDraft': IO<typeof S.LotCreateDraftInput, typeof S.LotDTO>;
  'lot.updateDraft': IOx<typeof S.LotUpdateDraftInput, LotDTO & { before: LotDTO }>;
  'lot.discardDraft': IOx<typeof S.LotRef, { discarded: LotDTO }>;
  'lot.submit': IOx<typeof S.LotSubmitInput, LotDTO & { operationId: string }>;
  'lot.amend': IOx<typeof S.LotAmendInput, LotDTO & { amendments: unknown[] }>;
  'lot.recall': IO<typeof S.LotRecallInput, typeof S.LotView>;
  'operation.merge': IO<typeof S.OperationMergeInput, typeof S.OperationResultDTO>;
  'operation.split': IO<typeof S.OperationSplitInput, typeof S.OperationResultDTO>;
  'operation.process': IO<typeof S.OperationProcessInput, typeof S.OperationResultDTO>;
  'transfer.dispatch': IO<typeof S.TransferDispatchInput, typeof S.TransferDTO>;
  'transfer.cancel': IO<typeof S.TransferRef, typeof S.TransferDTO>;
  'transfer.receive': IO<typeof S.TransferReceiveInput, typeof S.TransferDTO>;
  'sample.create': IO<typeof S.SampleCreateInput, typeof S.SampleDTO>;
  'sample.send': IO<typeof S.SampleSendInput, typeof S.SampleDTO>;
  'testOrder.request': IO<typeof S.TestOrderRequestInput, typeof S.TestOrderDTO>;
  'testOrder.retest': IO<typeof S.TestOrderRetestInput, typeof S.TestOrderDTO>;
  'testOrder.accept': IO<typeof S.TestOrderRef, typeof S.TestOrderDTO>;
  'testOrder.reject': IO<typeof S.TestOrderRejectInput, typeof S.TestOrderDTO>;
  'resultSet.saveDraft': IO<typeof S.ResultSetSaveDraftInput, typeof S.ResultSetDTO>;
  'resultSet.submit': IO<typeof S.ResultSetSubmitInput, typeof S.ResultSetDTO>;
  'resultSet.return': IO<typeof S.ResultSetReturnInput, typeof S.ResultSetDTO>;
  'resultSet.sign': IO<typeof S.ResultSetSignInput, typeof S.ResultSetDTO>;
  'resultSet.startAmendment': IO<typeof S.ResultSetStartAmendmentInput, typeof S.ResultSetDTO>;
  'qa.openReview': IO<typeof S.QaOpenReviewInput, typeof S.QaReviewDTO>;
  'qa.decide': IO<typeof S.QaDecideInput, typeof S.QaReviewDTO>;
  'qa.releaseQuarantine': IO<typeof S.QaQuarantineDecisionInput, typeof S.QaReviewDTO>;
  'qa.rejectQuarantine': IO<typeof S.QaQuarantineDecisionInput, typeof S.QaReviewDTO>;
  'investigation.raise': IO<typeof S.InvestigationRaiseInput, typeof S.InvestigationRaiseDTO>;
  'investigation.clear': IO<typeof S.InvestigationClearInput, typeof S.InvestigationClearDTO>;
  'material.create': IO<typeof S.MaterialCreateInput, typeof S.MaterialDTO>;
  'catalog.seedDefaults': IO<typeof S.CatalogSeedDefaultsInput, typeof S.CatalogSeedDefaultsOutput>;
  'spec.create': IO<typeof S.SpecCreateInput, typeof S.SpecDTO>;
  'specVersion.createDraft': IO<typeof S.SpecVersionCreateDraftInput, typeof S.SpecVersionDTO>;
  'specVersion.updateDraft': IOx<
    typeof S.SpecVersionUpdateDraftInput,
    SpecVersionDTO & { before: SpecVersionDTO }
  >;
  'specVersion.approve': IOx<
    typeof S.SpecVersionApproveInput,
    SpecVersionDTO & { retired: SpecVersionDTO | null }
  >;
  'specVersion.retire': IO<typeof S.SpecVersionRef, typeof S.SpecVersionDTO>;
  'site.create': IO<typeof S.SiteCreateInput, typeof S.SiteDTO>;
  'site.update': IOx<typeof S.SiteUpdateInput, SiteDTO & { before: SiteDTO }>;
  'org.create': IO<typeof S.OrgCreateInput, typeof S.OrgCreateOutput>;
  'org.update': IOx<typeof S.OrgUpdateInput, OrgDTO & { before: OrgDTO }>;
  'member.invite': IO<typeof S.MemberInviteInput, typeof S.InviteDTO>;
  'member.updateRoles': IOx<
    typeof S.MemberUpdateRolesInput,
    MembershipDTO & { before: MembershipDTO }
  >;
  'member.suspend': IOx<typeof S.MemberSuspendInput, MembershipDTO & { before: MembershipDTO }>;
  'invite.accept': IOx<
    typeof S.InviteAcceptInput,
    Out<typeof S.InviteAcceptOutput> & { inviteId: string }
  >;
  'partner.request': IO<typeof S.PartnerRequestInput, typeof S.PartnerLinkDTO>;
  'partner.respond': IO<typeof S.PartnerRespondInput, typeof S.PartnerLinkDTO>;
  'partner.revoke': IO<typeof S.PartnerRevokeInput, typeof S.PartnerLinkDTO>;
  'passport.publish': IO<typeof S.PassportPublishInput, typeof S.PassportRefDTO>;
  'passport.revoke': IO<typeof S.PassportRevokeInput, typeof S.PassportRefDTO>;
  'notification.markRead': IO<typeof S.NotificationMarkReadInput, typeof S.NotificationMarkResult>;
  'notification.markAllRead': { input: Empty; output: Out<typeof S.NotificationMarkResult> };
  'profile.update': IO<typeof S.ProfileUpdateInput, typeof S.ProfileDTO>;
  'sandbox.reset': IO<typeof S.SandboxResetInput, typeof S.SandboxResetDTO>;
  'sandbox.storyCheckpoint': IO<typeof S.SandboxCheckpointInput, typeof S.SandboxCheckpointDTO>;
  'sandbox.storyAdvance': IO<typeof S.StoryAdvanceInput, typeof S.StoryAdvanceDTO>;
}

export type QueryName = keyof Queries;
export type CommandName = keyof Commands;
/** Commands sent as multipart by `uploadEvidence`, outside the JSON command map. */
export const MULTIPART_COMMANDS = ['evidence.upload', 'evidence.supersede'] as const;
