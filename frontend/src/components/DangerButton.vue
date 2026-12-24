<script setup lang="ts">
// 確認 Modal を開くボタンとしても使うため、form 内で意図せず submit しないよう既定は button にする。
withDefaults(defineProps<{ type?: 'button' | 'submit' | 'reset' }>(), { type: 'button' });
</script>

<template>
    <button
        :type="type"
        class="btn btn-error whitespace-nowrap"
    >
        <slot />
    </button>
</template>
