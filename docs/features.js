// Add a feature here, guard its entry point and add a test. To pilot, use
// a false default and a true override for just one region.
export const defaults = Object.freeze({conditions:true, fieldGuide:true, trafficEmbed:true});
export const overrides = {
  'lake-placid': {},
  candlewood: {},
  'windham-hunter': {},
  wallenpaupack: {}
};
export function enabled(slug, key, config=overrides){
  if(!Object.hasOwn(defaults,key)) throw new Error('Unknown feature '+key);
  return config[slug]?.[key] ?? defaults[key];
}
