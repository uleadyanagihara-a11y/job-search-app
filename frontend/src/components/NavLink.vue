<script setup lang="ts">
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

// active は呼び出し側が route 名で判定して渡す（旧 `route().current()` の置き換え）。
const props = defineProps<{ to: RouteLocationRaw; active?: boolean }>();

const stateClasses = computed(() =>
    props.active
        ? 'border-primary-400 text-fg-strong'
        : 'border-transparent text-fg-subtle hover:border-line-strong hover:text-fg-secondary',
);
</script>

<template>
    <!-- header の高さいっぱいに広がるため、focus の枠は内側に描く -->
    <RouterLink
        :to="to"
        class="inline-flex items-center border-b-2 px-1 pt-1 text-sm font-medium transition duration-150 ease-in-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fg-strong"
        :class="stateClasses"
        :aria-current="active ? 'page' : undefined"
    >
        <slot />
    </RouterLink>
</template>
