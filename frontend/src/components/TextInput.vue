<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';

const model = defineModel<string>({ required: true });

const input = useTemplateRef<HTMLInputElement>('input');

// 画面遷移後の SPA では HTML の autofocus が効かないことがあるため、mount 時に明示的に focus する。
onMounted(() => {
    if (input.value?.hasAttribute('autofocus')) {
        input.value.focus();
    }
});

defineExpose({ focus: () => input.value?.focus() });
</script>

<template>
    <input
        ref="input"
        v-model="model"
        class="input aria-invalid:input-error"
    >
</template>
