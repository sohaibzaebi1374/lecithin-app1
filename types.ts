
export enum Site {
  Semnan = 'semnan',
  Kermanshah = 'kermanshah'
}

export enum ExpanderState {
  Exists = 'with',
  DoesNotExist = 'no'
}

export enum LineMode {
  Normal = 'normal',
  CanolaSoya = 'canola'
}

export interface PredictionInputs {
  site: Site;
  ffa: number;
  oilTonnage: number;
  actualHours: number;
  expander?: ExpanderState;
  lineMode?: LineMode;
}

export interface ExcelData {
  sheets: Record<string, any[][]>;
}
