<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

// ボタンの見た目の link（別の画面へ進む主な操作）。API を呼ぶ操作は PrimaryButton / SecondaryButton を使う。
defineProps<{ to: RouteLocationRaw }>();
</script>

<template>
    <RouterLink
        :to="to"
        class="btn btn-primary btn-sm"
    >
        <slot />
    </RouterLink>
</template>
