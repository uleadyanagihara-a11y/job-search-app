<script setup lang="ts">
// Breeze の `v-model:checked` は使わず、通常の v-model（boolean）にする。
// slot に渡した文言と checkbox を 1 つの label で包む。name などの属性は中の input に付く。
defineOptions({ inheritAttrs: false });

const checked = defineModel<boolean>({ required: true });
</script>

<template>
    <label class="inline-flex items-center gap-2 text-sm text-fg-secondary">
        <input
            v-model="checked"
            v-bind="$attrs"
            type="checkbox"
            class="checkbox checkbox-primary checkbox-sm"
        >
        <slot />
    </label>
</template>
