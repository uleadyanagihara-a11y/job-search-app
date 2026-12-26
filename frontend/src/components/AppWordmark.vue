<script setup lang="ts">
import { APP_NAME } from '@/constants/app';

// アプリ名の文字ロゴ（docs/domain-design.md 12 章「骨組みの見直し」）。画像・web フォントは使わない。
// 印（虫眼鏡）は飾りで、名前は文字で伝える。tone: inverse は濃い面（emphasis）の上に置くとき。
withDefaults(defineProps<{ size?: 'md' | 'lg'; tone?: 'default' | 'inverse' }>(), { size: 'md', tone: 'default' });
</script>

<template>
    <span
        class="inline-flex items-center"
        :class="size === 'lg' ? 'gap-3' : 'gap-2'"
    >
        <span
            aria-hidden="true"
            class="grid shrink-0 place-content-center rounded-field"
            :class="[
                size === 'lg' ? 'size-10' : 'size-8',
                tone === 'inverse' ? 'bg-surface text-primary-700' : 'bg-emphasis text-fg-on-emphasis',
            ]"
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                :class="size === 'lg' ? 'size-6' : 'size-5'"
            >
                <circle
                    cx="10.5"
                    cy="10.5"
                    r="6"
                />
                <path d="M19.5 19.5l-4.6-4.6" />
            </svg>
        </span>

        <span
            class="font-bold tracking-tight"
            :class="[size === 'lg' ? 'text-2xl' : 'text-lg', tone === 'inverse' ? 'text-fg-on-emphasis' : 'text-fg-strong']"
        >
            {{ APP_NAME }}
        </span>
    </span>
</template>
