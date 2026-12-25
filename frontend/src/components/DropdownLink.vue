<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

// Dropdown の項目。`to` があれば画面遷移の RouterLink、無ければ button（logout 等の API 呼び出し用。§3.3 で link にしない）。
// 見た目は親（Dropdown）の menu が li の子に当てる。li で包むため、属性と event は中の link / button に渡す。
defineOptions({ inheritAttrs: false });

defineProps<{ to?: RouteLocationRaw }>();
</script>

<template>
    <li>
        <RouterLink
            v-if="to !== undefined"
            v-bind="$attrs"
            :to="to"
        >
            <slot />
        </RouterLink>
        <button
            v-else
            v-bind="$attrs"
            type="button"
        >
            <slot />
        </button>
    </li>
</template>
