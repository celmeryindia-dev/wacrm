import type { Model } from 'mongoose';

import {
  AccountInvitationModel,
  AccountModel,
  MemberPresenceModel,
  ProfileModel,
} from './accounts.model.ts';
import {
  AiConfigModel,
  AiKnowledgeChunkModel,
  AiKnowledgeDocumentModel,
  AiUsageLogModel,
} from './ai.model.ts';
import {
  AutomationLogModel,
  AutomationModel,
  AutomationPendingExecutionModel,
} from './automations.model.ts';
import { BroadcastModel, BroadcastRecipientModel } from './broadcasts.model.ts';
import {
  ContactModel,
  ContactNoteModel,
  CustomFieldModel,
  TagModel,
} from './crm.model.ts';
import { FlowModel, FlowRunEventModel, FlowRunModel } from './flows.model.ts';
import {
  ConversationModel,
  MessageModel,
  MessageReactionModel,
  QuickReplyModel,
} from './inbox.model.ts';
import { DealModel, PipelineModel, PipelineStageModel } from './pipelines.model.ts';
import {
  ApiKeyModel,
  MediaAssetModel,
  NotificationModel,
  WebhookEndpointModel,
} from './platform.model.ts';
import {
  MessageTemplateModel,
  PendingMessageStatusModel,
  WhatsappConfigModel,
} from './whatsapp.model.ts';

export * from './accounts.model.ts';
export * from './ai.model.ts';
export * from './automations.model.ts';
export * from './broadcasts.model.ts';
export * from './crm.model.ts';
export * from './flows.model.ts';
export * from './inbox.model.ts';
export * from './pipelines.model.ts';
export * from './platform.model.ts';
export * from './whatsapp.model.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ALL_MODELS: Model<any>[] = [
  AccountModel,
  ProfileModel,
  AccountInvitationModel,
  MemberPresenceModel,
  ContactModel,
  TagModel,
  CustomFieldModel,
  ContactNoteModel,
  ConversationModel,
  MessageModel,
  MessageReactionModel,
  QuickReplyModel,
  WhatsappConfigModel,
  MessageTemplateModel,
  PendingMessageStatusModel,
  PipelineModel,
  PipelineStageModel,
  DealModel,
  BroadcastModel,
  BroadcastRecipientModel,
  AutomationModel,
  AutomationLogModel,
  AutomationPendingExecutionModel,
  FlowModel,
  FlowRunModel,
  FlowRunEventModel,
  AiConfigModel,
  AiKnowledgeDocumentModel,
  AiKnowledgeChunkModel,
  AiUsageLogModel,
  ApiKeyModel,
  WebhookEndpointModel,
  NotificationModel,
  MediaAssetModel,
];
