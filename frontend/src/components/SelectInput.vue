<script setup lang="ts">
// option は slot で渡す。値は文字列で受け、数値への変換は呼び出し側で行う。
// daisyUI の select は flex で文字を縦の中央に置く。呼び出し側が他の入力欄と同じ `block` を渡しても
// 文字が上に寄らないよう、flex を優先させる（flex!）。
const model = defineModel<string>({ required: true });
</script>

<template>
    <select
        v-model="model"
        class="select flex! aria-invalid:select-error"
    >
        <slot />
    </select>
</template>
