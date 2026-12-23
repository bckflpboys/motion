import { BoardAspectRatio } from '@/types/board';

export interface UserPreferences {
  theme: 'light' | 'dark';
  defaultAspectRatio: BoardAspectRatio;
  defaultExportFps: 24 | 30 | 60 | 120;
  intelligentFitDefault: boolean;
  emailDigest: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  defaultAspectRatio: '16:9',
  defaultExportFps: 60,
  intelligentFitDefault: true,
  emailDigest: false,
};

