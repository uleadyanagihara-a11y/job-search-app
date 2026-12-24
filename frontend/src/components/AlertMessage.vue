<script setup lang="ts">
// form 全体の失敗（422 以外の ApiError、form の field に無い key の 422、読み込みの失敗など）を伝える。field の error は InputError を使う。
// alert-soft の文字色は error の色そのもので、薄い地の上では読みにくいため、濃い色を重ねる。
</script>

<template>
    <p
        role="alert"
        class="alert alert-error alert-soft text-danger-900"
    >
        <slot />
    </p>
</template>
