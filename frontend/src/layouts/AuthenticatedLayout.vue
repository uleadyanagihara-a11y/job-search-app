<script setup lang="ts">
import { computed } from 'vue';
import ShellSidebar from '@/layouts/ShellSidebar.vue';
import ShellTopbar from '@/layouts/ShellTopbar.vue';
import { useProto } from '@/proto/proto';
import { useAuthStore } from '@/stores/auth';

// ログイン後の画面の骨組み。画面は header slot に見出し（PageHeading）、default slot に内容を渡す。
// 幅・左右の余白・見出しと内容の間隔は骨組みが持つ（画面側では付けない）。
//
// 見本（M2.5b）: 骨組みを案で切り替える。
//   a: 上部ヘッダー型（ShellTopbar） / b: サイドバー型（ShellSidebar） / c: ロール別型（求職者は a、企業担当者は b）
const auth = useAuthStore();
const { skeleton } = useProto();

const shell = computed(() => {
    if (skeleton.value === 'b') {
        return ShellSidebar;
    }

    if (skeleton.value === 'c' && auth.user.value?.role === 'company') {
        return ShellSidebar;
    }

    return ShellTopbar;
});
</script>

<template>
    <component :is="shell">
        <template
            v-if="$slots.header"
            #header
        >
            <slot name="header" />
        </template>

        <slot />
    </component>
</template>
