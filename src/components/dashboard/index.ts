/**
 * Dashboard Components
 * 
 * Components for the 3-panel report creation dashboard.
 */

export { TestSelectionPanel } from './TestSelectionPanel';
export type { TestSelectionPanelProps } from './TestSelectionPanel';

export { InputFieldsPanel } from './InputFieldsPanel';
export type { InputFieldsPanelProps } from './InputFieldsPanel';

export { PatientInfoForm } from './PatientInfoForm';
export type { PatientInfoFormProps } from './PatientInfoForm';

export { 
  EmptyFieldWarning, 
  getEmptyPatientFields, 
  hasEmptyPatientFields 
} from './EmptyFieldWarning';
export type { EmptyFieldWarningProps } from './EmptyFieldWarning';

export { LivePreviewPanel } from './LivePreviewPanel';
export type { LivePreviewPanelProps } from './LivePreviewPanel';

export { ReportDashboard } from './ReportDashboard';
export type { ReportDashboardProps } from './ReportDashboard';
