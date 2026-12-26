<script setup lang="ts">
// 携帯で navigation を開閉する button。開閉の状態は aria-expanded で伝え、開く対象を aria-controls で指す。
defineProps<{ open: boolean; controls: string }>();
</script>

<template>
    <button
        type="button"
        :aria-controls="controls"
        :aria-expanded="open ? 'true' : 'false'"
        class="btn btn-square btn-ghost"
    >
        <span class="sr-only">メニュー</span>
        <svg
            class="h-6 w-6"
            stroke="currentColor"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path
                v-if="!open"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 6h16M4 12h16M4 18h16"
            />
            <path
                v-else
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
            />
        </svg>
    </button>
</template>
