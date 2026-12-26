import type { Role } from '@/types/api';

// これから足す予定の navigation の項目（docs/domain-design.md 11 章の M3〜M5.5）。
// 見本で「項目が増えたときの見え方」を確かめるためのもので、画面はまだ無い（押すと最初の画面へ行く）。
// 本物の項目（src/layouts/navigation.ts）の 1 つ目（ホーム）の後ろに挟む。
export const plannedNavigationLabels: Record<Role, readonly string[]> = {
    seeker: ['求人を探す', '応募履歴', 'メッセージ', '履歴書'],
    company: ['求人管理', '応募者', 'メッセージ', '企業情報'],
};
