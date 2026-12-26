import { ref } from 'vue';

// M2.5b（画面の骨組みの見直し）の見本を切り替える。試作専用で、適用の作業には持ち込まない。
//   a: 上部ヘッダー型 / b: サイドバー型 / c: ロール別型（求職者は a、企業担当者は b）
// 既定は VITE_PROTO_SKELETON（test を案ごとに実行するとき）で、画面からの切り替えは localStorage に残す。
export type Skeleton = 'a' | 'b' | 'c';

const SKELETONS: readonly Skeleton[] = ['a', 'b', 'c'];

function isSkeleton(value: unknown): value is Skeleton {
    return SKELETONS.includes(value as Skeleton);
}

function read(key: string): string | null {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function write(key: string, value: string): void {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        // 保存できなくても、その場の切り替えは効く。
    }
}

const stored = read('proto.skeleton');
const fromEnv = import.meta.env.VITE_PROTO_SKELETON;

const skeleton = ref<Skeleton>(isSkeleton(stored) ? stored : isSkeleton(fromEnv) ? fromEnv : 'a');
// これから足す項目（求人を探す・応募履歴など）も navigation に並べるか。項目が増えたときの見え方を確かめる。
const futureNav = ref(read('proto.nav') === 'future');
// 切り替え用の操作盤を出すか（撮影と test では出さない）。
const panelVisible = ref(read('proto.panel') !== 'off' && import.meta.env.MODE !== 'test');

export function useProto() {
    return {
        skeleton,
        futureNav,
        panelVisible,
        setSkeleton(value: Skeleton): void {
            skeleton.value = value;
            write('proto.skeleton', value);
        },
        setFutureNav(value: boolean): void {
            futureNav.value = value;
            write('proto.nav', value ? 'future' : 'current');
        },
    };
}
