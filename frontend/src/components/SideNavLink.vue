<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

// 縦に並べる navigation（画面の横）の項目。見た目は親の menu（ul）が li の子に当てる。
// active は NavLink と同じく呼び出し側が route 名で判定して渡す。li で包むため、属性は中の link に渡す。
defineOptions({ inheritAttrs: false });

defineProps<{ to: RouteLocationRaw; active?: boolean }>();
</script>

<template>
    <li>
        <RouterLink
            v-bind="$attrs"
            :to="to"
            class="py-2 font-medium"
            :aria-current="active ? 'page' : undefined"
        >
            <slot />
        </RouterLink>
    </li>
</template>
