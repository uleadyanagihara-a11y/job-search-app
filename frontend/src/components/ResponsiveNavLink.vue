<script setup lang="ts">
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

// `to` が無ければ button（logout 等の API 呼び出し用）。active の判定は NavLink と同じく呼び出し側で行う。
const props = defineProps<{ to?: RouteLocationRaw; active?: boolean }>();

// 画面の端まで広がるため、focus の枠は内側に描く。
const classes = computed(() => [
    'block w-full border-l-4 py-2 ps-3 pe-4 text-start text-base font-medium transition duration-150 ease-in-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fg-strong',
    props.active
        ? 'border-primary-400 bg-primary-50 text-primary-700'
        : 'border-transparent text-fg-muted hover:border-line-strong hover:bg-surface-hover hover:text-fg-strong',
]);
</script>

<template>
    <RouterLink
        v-if="to !== undefined"
        :to="to"
        :class="classes"
        :aria-current="active ? 'page' : undefined"
    >
        <slot />
    </RouterLink>
    <button
        v-else
        type="button"
        :class="classes"
    >
        <slot />
    </button>
</template>
