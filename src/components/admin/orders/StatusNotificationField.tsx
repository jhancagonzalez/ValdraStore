import type { UIFieldServerComponent } from "payload";
import { hasAdminRole } from "@/access/roles";
import { StatusNotificationButton } from "./StatusNotificationButton";

export const StatusNotificationField: UIFieldServerComponent = ({ payload, req }) => {
  if (!hasAdminRole(req.user)) return null;
  return <StatusNotificationButton apiRoute={payload.config.routes.api} />;
};
