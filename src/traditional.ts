import data from "./data/traditional.json";

export interface Asterism {
  name: string;
  region: string;
  members: number[];
  segments: number[][];
  cluster?: string;
  missing?: (string | number)[];
}
export const groups: readonly Asterism[] = data.groups;
export const regions = data.regions;
export const memberNames = new Map(Object.entries(data.names).map(([hip, names]) => [Number(hip), names]));
export const byGroupName = new Map(groups.map(group => [group.name, group]));
export const examples = [
  { title: "北斗与紫微垣", names: ["北斗", "紫微左垣", "紫微右垣", "勾陈"] },
  { title: "牛郎、织女与天津四", names: ["河鼓", "织女", "天津"] },
  { title: "参宿与猎户座", names: ["参宿"] },
  { title: "昴宿与昴星团", names: ["昴宿"] },
  { title: "心宿与天蝎座", names: ["心宿"] },
];
export const exampleGroups = examples.flatMap(item => item.names.map(name => byGroupName.get(name)!));
