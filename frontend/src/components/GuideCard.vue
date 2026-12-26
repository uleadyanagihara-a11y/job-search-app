<script setup lang="ts">
// 案内の 1 項目（ログイン後の最初の画面に並べる）。見出し・説明と、下に操作（link や「準備中」の札）を置く。
defineProps<{ title: string; description: string }>();
</script>

<template>
    <li class="card bg-surface shadow-sm">
        <div class="flex flex-1 flex-col gap-3 p-5">
            <h2 class="font-semibold text-fg-strong">
                {{ title }}
            </h2>

            <p class="text-sm text-fg-muted">
                {{ description }}
            </p>

            <div class="mt-auto pt-2">
                <slot />
            </div>
        </div>
    </li>
</template>
