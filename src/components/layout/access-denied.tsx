import { Button, Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import type { Role } from "@/lib/auth/types";
import { roleLabel } from "@/lib/auth/types";
import { ROLE_HOME } from "@/lib/rbac";

/** Friendly 403 shown inside the shell when a role opens a forbidden page. */
export function AccessDenied({ role }: { role: Role }) {
  return (
    <Card className="mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-bad-soft text-bad">
        <Icon name="lock" size={24} />
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[19px] font-bold text-fg">دسترسی به این بخش مجاز نیست</h1>
        <p className="text-[13px] leading-6 text-mute">
          نقش فعلی شما «{roleLabel(role)}» است و اجازه مشاهده این صفحه را ندارد. اگر فکر می‌کنید این
          یک خطا است، با مدیر کلینیک هماهنگ کنید.
        </p>
      </div>
      <Button href={ROLE_HOME[role]} icon="grid">
        بازگشت به داشبورد
      </Button>
    </Card>
  );
}
