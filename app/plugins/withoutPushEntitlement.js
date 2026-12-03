// expo-notifications adds the push (APNs) entitlement whenever it is installed, but the app
// only schedules local reminders. Push needs a paid developer account and a provisioning
// profile with the capability, so take it out again.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withoutPushEntitlement(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
