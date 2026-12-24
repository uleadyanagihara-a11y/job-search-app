<script setup lang="ts">
// 操作の結果や案内を伝える（role="status"）。失敗は AlertMessage、保存ボタンの脇の「保存しました。」は SavedStatus を使う。
// tone: success は完了の通知、neutral は案内。
// alert-soft の文字色は success の色そのもので、薄い地の上では読みにくいため、濃い色を重ねる。
withDefaults(defineProps<{ tone?: 'success' | 'neutral' }>(), { tone: 'success' });
</script>

<template>
    <p
        role="status"
        class="alert alert-soft"
        :class="tone === 'success' ? 'alert-success text-success-700' : 'text-fg-strong'"
    >
        <slot />
    </p>
</template>
