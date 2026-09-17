export const branding = {
  appName: 'Name',
  tagline: 'Enterprise Management System',
  version: '1.0.0',
  copyright: `© ${new Date().getFullYear()} Name. All rights reserved.`,
} as const;

export type BrandingConfig = typeof branding;
