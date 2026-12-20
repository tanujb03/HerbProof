// profile.update (P50): the signed-in user's own preferences: theme, language, voice, tour step.
// USER scope: a preference belongs to the person, not to an organisation.
import { ProfileDTO, ProfileUpdateInput } from '@herbproof/shared';

import { defineCommand } from '../../core/command/defineCommand.js';

export const profileUpdate = defineCommand({
  name: 'profile.update',
  tier: 'DRAFT',
  scope: 'USER',
  roles: 'ANY_MEMBER',
  input: ProfileUpdateInput,
  output: ProfileDTO,
  describe: {
    en: 'Change your own preferences: theme, language, voice input, tour progress',
    hi: 'अपनी पसंद बदलें: थीम, भाषा, आवाज़ इनपुट, टूर की प्रगति',
    mr: 'तुमच्या आवडी बदला: थीम, भाषा, आवाज इनपुट, टूरची प्रगती',
  },
  handler: async (ctx, input, tx) => {
    const u = await tx.user.update({
      where: { id: ctx.user.id },
      data: {
        ...(input.theme !== undefined && { theme: input.theme }),
        ...(input.locale !== undefined && { locale: input.locale }),
        ...(input.voiceEnabled !== undefined && { voiceEnabled: input.voiceEnabled }),
        ...(input.tourStep !== undefined && { tourStep: input.tourStep }),
      },
      select: { id: true, theme: true, locale: true, voiceEnabled: true, tourStep: true },
    });
    return {
      userId: u.id,
      theme: u.theme as 'light' | 'dark' | 'system',
      locale: u.locale as 'en' | 'hi' | 'mr',
      voiceEnabled: u.voiceEnabled,
      tourStep: u.tourStep,
    };
  },
  audit: (input, out) => [{ entityType: 'USER', entityId: out.userId, after: input }],
  copilot: { expose: true },
});
