import {
  LayoutDashboard,Users,Activity,FileText,Stethoscope,Bell,History,CalendarDays,ClipboardCheck,NotebookPen,Settings2,ShieldCheck,Sparkles,
} from 'lucide-react';

const overview=['overview','Overview',LayoutDashboard];
const patients=['patients','Patients',Users];
const monitoring=['monitoring','Health monitoring',Activity];
const reports=['reports','Medical reports',FileText];
const intelligence=['intelligence','Nexus Intelligence',Sparkles];
const alerts=['alerts','Alert center',Bell];
const history=['history','Patient history',History];
const tasks=['tasks','Follow-ups',ClipboardCheck];
const appointments=['appointments','Appointments',CalendarDays];
const handover=['handover','Shift handover',NotebookPen];
const settings=['settings','Settings',Settings2];
export const navigation = {
  doctor:[overview,patients,monitoring,reports,intelligence,['briefing','Doctor briefing',Stethoscope],alerts,history,tasks,appointments,handover,settings],
  nurse:[overview,['patients','Assigned patients',Users],monitoring,alerts,tasks,history,appointments,handover,settings],
  patient:[['overview','My health',LayoutDashboard],reports,appointments,['notifications','Notifications',Bell],['settings','Profile and language',Settings2]],
  admin:[['overview','System overview',LayoutDashboard],['staff','Staff management',Stethoscope],['manage-patients','Patient management',Users],['audit','Audit logs',ShieldCheck],settings],
};
