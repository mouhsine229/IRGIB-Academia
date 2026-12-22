import { requireRole } from "@/lib/auth";
import { SpaceLayout } from "@/components/space";
export default async function Layout({children}:{children:React.ReactNode}){const user=await requireRole("STUDENT");return <SpaceLayout user={user}>{children}</SpaceLayout>}
