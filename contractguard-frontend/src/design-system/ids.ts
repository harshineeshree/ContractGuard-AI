// Ids that tie a tab to its panel (aria-controls / aria-labelledby).
export const tabId = (prefix: string, value: string) => `${prefix}-tab-${value}`;
export const panelId = (prefix: string, value: string) => `${prefix}-panel-${value}`;
