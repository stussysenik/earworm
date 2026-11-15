// Generated iOS projects ship without CODE_SIGN_STYLE, so Xcode refuses to
// provision for a physical device ("Automatic signing is disabled") even when
// -allowProvisioningUpdates is passed. Re-assert it after every prebuild.
const { withXcodeProject } = require('expo/config-plugins');

module.exports = function withAutomaticSigning(config) {
  return withXcodeProject(config, (cfg) => {
    const appId = cfg.ios && cfg.ios.bundleIdentifier;
    const section = cfg.modResults.pbxXCBuildConfigurationSection();

    for (const key of Object.keys(section)) {
      const settings = section[key] && section[key].buildSettings;
      const raw = settings && settings.PRODUCT_BUNDLE_IDENTIFIER;
      // xcode hands back the quoted literal (`"app.earworm.mobile"`), so the
      // compare must strip quotes or it silently matches nothing.
      const bundleId = typeof raw === 'string' ? raw.replace(/^"|"$/g, '') : null;
      if (!bundleId || !appId) continue;
      if (bundleId !== appId && !bundleId.startsWith(`${appId}.`)) continue;
      settings.CODE_SIGN_STYLE = 'Automatic';
    }

    return cfg;
  });
};
