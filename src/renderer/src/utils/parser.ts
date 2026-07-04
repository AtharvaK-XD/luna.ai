import { ActionInfo } from '../types';

interface ParsedResult {
  cleanText: string;
  actions: ActionInfo[];
}

/**
 * Extracts action tags from a message and returns the cleaned text along with the action array.
 * Action tag format: [[ACTION: type, { "param": "value" }]]
 */
export const parseActions = (text: string): ParsedResult => {
  const actions: ActionInfo[] = [];
  let cleanText = text;

  // Regex to match [[ACTION: type, {json}]]
  // We make it non-greedy to match multiple actions if present
  const regex = /\[\[ACTION:\s*([a-zA-Z_]+)\s*,\s*({[\s\S]*?})\s*\]\]/g;
  
  let match;
  // We use a separate loop to find matches and rebuild cleanText
  while ((match = regex.exec(text)) !== null) {
    const type = match[1] as ActionInfo['type'];
    const jsonStr = match[2];
    
    try {
      const params = JSON.parse(jsonStr);
      actions.push({
        type,
        params,
        status: 'pending'
      });
    } catch (e) {
      console.error('Failed to parse action JSON:', jsonStr, e);
    }
  }

  // Remove the action tags from cleanText
  cleanText = text.replace(regex, '').trim();

  return {
    cleanText,
    actions
  };
};

/**
 * Checks if a string contains any action tags
 */
export const hasActions = (text: string): boolean => {
  const regex = /\[\[ACTION:\s*([a-zA-Z_]+)\s*,\s*({[\s\S]*?})\s*\]\]/;
  return regex.test(text);
};
