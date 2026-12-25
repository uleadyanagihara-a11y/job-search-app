<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

// 文中や form の脇に置く link。`to` があれば画面遷移の RouterLink、無ければ button（API 呼び出し用。§3.3 で link にしない）。
// 色だけに頼らず link と分かるよう、下線は常に出す。
defineProps<{ to?: RouteLocationRaw }>();

const classes = 'link text-sm font-medium text-primary-700 hover:text-fg-strong';
</script>

<template>
    <RouterLink
        v-if="to !== undefined"
        :to="to"
        :class="classes"
    >
        <slot />
    </RouterLink>
    <button
        v-else
        type="button"
        :class="classes"
        class="disabled:cursor-default disabled:opacity-50"
    >
        <slot />
    </button>
</template>
