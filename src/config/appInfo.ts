import appVersionMeta from '../../app-version.json';

export interface AppVersionInfo {
  appId: string;
  appName: string;
  versionName: string;
  versionCode: number;
}

export const APP_INFO: AppVersionInfo = {
  appId: appVersionMeta.appId,
  appName: appVersionMeta.appName,
  versionName: appVersionMeta.versionName,
  versionCode: appVersionMeta.versionCode,
};
