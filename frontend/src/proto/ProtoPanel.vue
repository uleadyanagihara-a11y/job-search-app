<script setup lang="ts">
import { useProto, type Skeleton } from '@/proto/proto';

// 見本（M2.5b）を切り替える操作盤。画面の右下に出す。試作専用で、適用の作業には持ち込まない。
const { skeleton, futureNav, setSkeleton, setFutureNav } = useProto();

const skeletons: readonly { value: Skeleton; label: string; title: string }[] = [
    { value: 'a', label: '案 A', title: '上部ヘッダー型' },
    { value: 'b', label: '案 B', title: 'サイドバー型' },
    { value: 'c', label: '案 C', title: 'ロール別型（求職者は A、企業担当者は B）' },
];
</script>

<template>
    <aside
        aria-label="見本の切り替え"
        class="fixed bottom-3 right-3 z-40 flex flex-wrap items-center gap-2 rounded-box border border-line bg-surface p-2 text-xs shadow-sm"
    >
        <span class="px-1 font-semibold text-fg-muted">見本</span>

        <div class="join">
            <button
                v-for="item in skeletons"
                :key="item.value"
                type="button"
                class="btn btn-xs join-item"
                :class="{ 'btn-primary': skeleton === item.value }"
                :title="item.title"
                :aria-pressed="skeleton === item.value ? 'true' : 'false'"
                @click="setSkeleton(item.value)"
            >
                {{ item.label }}
            </button>
        </div>

        <div class="join">
            <button
                type="button"
                class="btn btn-xs join-item"
                :class="{ 'btn-primary': !futureNav }"
                :aria-pressed="!futureNav ? 'true' : 'false'"
                @click="setFutureNav(false)"
            >
                今の項目
            </button>
            <button
                type="button"
                class="btn btn-xs join-item"
                :class="{ 'btn-primary': futureNav }"
                title="これから足す項目（求人を探す・応募履歴など）も並べる"
                :aria-pressed="futureNav ? 'true' : 'false'"
                @click="setFutureNav(true)"
            >
                項目が増えたとき
            </button>
        </div>
    </aside>
</template>
