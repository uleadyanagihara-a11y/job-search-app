<script setup lang="ts">
// 状態を短く示す札（「準備中」など）。badge-soft の文字色は基調色そのもので薄い地の上では読みにくいため、濃い色を重ねる。
withDefaults(defineProps<{ tone?: 'neutral' | 'primary' }>(), { tone: 'neutral' });
</script>

<template>
    <span
        class="badge badge-soft whitespace-nowrap"
        :class="tone === 'primary' ? 'badge-primary text-primary-700' : 'text-fg-muted'"
    >
        <slot />
    </span>
</template>
