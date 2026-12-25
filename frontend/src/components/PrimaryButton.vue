<script setup lang="ts">
// form の送信ボタンとして使うことが多いため、既定の type は submit にする。
withDefaults(defineProps<{ type?: 'button' | 'submit' | 'reset' }>(), { type: 'submit' });
</script>

<template>
    <button
        :type="type"
        class="btn btn-primary whitespace-nowrap"
    >
        <slot />
    </button>
</template>
