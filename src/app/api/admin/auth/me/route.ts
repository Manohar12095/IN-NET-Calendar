import { getAdminSession } from "@/lib/admin/auth";
import { noStoreJson } from "@/lib/security/request-guard";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) {
    return noStoreJson({ error: "Unauthorized" }, { status: 401 });
  }
  return noStoreJson({
    admin: {
      id: admin.adminUserId,
      loginId: admin.loginId,
      displayName: admin.displayName,
      email: admin.email,
      role: admin.role,
      mfaEnabled: admin.mfaEnabled,
      mfaVerified: admin.mfaVerified,
      permissions: admin.permissions,
    },
  });
}
