import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { navigationItems as allNavigationItems } from '@/layouts/navigation';
import { plannedNavigationLabels } from '@/proto/futureNavigation';
import { useProto } from '@/proto/proto';
import { useAuthStore } from '@/stores/auth';

// ログイン後の骨組み（ShellTopbar・ShellSidebar）が共通で使う状態と操作。
// 見た目（上に並べるか、横に並べるか）だけを骨組みごとに書き、項目・active の判定・logout はここに 1 つだけ置く。

export interface ShellItem {
    key: string;
    /** route 名 */
    name: string;
    label: string;
    active: boolean;
}

export function useShell() {
    const auth = useAuthStore();
    const route = useRoute();
    const router = useRouter();
    const { futureNav } = useProto();

    // navigationItems は主な navigation（一覧と roles は ./navigation.ts）、settingsItems は user 名の menu
    // （携帯の menu では user 情報の下）に並べる。
    const navigationItems = computed<ShellItem[]>(() => {
        const role = auth.user.value?.role;
        const items = allNavigationItems
            .filter((item) => item.roles === undefined || (role !== undefined && item.roles.includes(role)))
            .map((item) => ({ key: item.name, name: item.name, label: item.label, active: route.name === item.name }));

        if (!futureNav.value || role === undefined) {
            return items;
        }

        // 見本: これから足す項目も並べる（画面は無いので、最初の画面へ送る。active にはしない）。
        const planned = plannedNavigationLabels[role].map((label) => ({
            key: `planned:${label}`,
            name: 'dashboard',
            label,
            active: false,
        }));

        return [...items.slice(0, 1), ...planned, ...items.slice(1)];
    });

    const settingsItems = computed<ShellItem[]>(() => [
        { key: 'profile', name: 'profile', label: 'プロフィール', active: route.name === 'profile' },
    ]);

    // 携帯の menu の開閉。画面遷移したら閉じる。
    const menuOpen = ref(false);

    watch(
        () => route.fullPath,
        () => {
            menuOpen.value = false;
        },
    );

    const loggingOut = ref(false);
    const logoutFailed = ref(false);

    // logout は link ではなく API 呼び出しの button にする（§3.3）。
    async function logout(): Promise<void> {
        if (loggingOut.value) {
            return;
        }

        loggingOut.value = true;
        logoutFailed.value = false;

        try {
            await auth.logout();
            // home は dashboard への redirect なので、未ログインの行き先である login へ直接送る（§6.1）。
            await router.push({ name: 'login' });
        } catch {
            logoutFailed.value = true;
        } finally {
            loggingOut.value = false;
        }
    }

    return { user: auth.user, navigationItems, settingsItems, menuOpen, loggingOut, logoutFailed, logout };
}
