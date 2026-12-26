<script setup lang="ts">
// 線で区切った区画を縦に並べる card（設定の画面など）。区画ごとの余白は、中に置く側が付ける。
</script>

<template>
    <div class="card divide-y divide-line bg-surface shadow-sm">
        <slot />
    </div>
</template>
