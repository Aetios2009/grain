export const Platform = {
  OS: 'android',
  select: <T>(obj: { android?: T; ios?: T; default?: T }): T | undefined =>
    obj.android ?? obj.default,
};
export const StyleSheet = {
  create: <T>(styles: T): T => styles,
  absoluteFillObject: {},
};
export default { Platform, StyleSheet };
