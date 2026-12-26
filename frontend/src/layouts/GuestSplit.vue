<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppWordmark from '@/components/AppWordmark.vue';
import { APP_TAGLINE } from '@/constants/app';

// 案 B の guest の画面: 左右分割型。lg（1024px）以上では左にサービスの紹介（濃い面）、右に見出し（h1）と form を置く。
// それより狭い幅では、紹介を文字ロゴとひとことの説明だけの帯にして上に置く。
const route = useRoute();
const title = computed(() => route.meta.title);

// 見本の文言（仮）。できること 3 点。
const points = ['求人を探して、そのまま応募できます', '応募から選考の状況まで、まとめて確かめられます', '企業は求人の公開と応募者の確認ができます'];
</script>

<template>
    <div class="grid min-h-dvh grid-rows-[auto_1fr] bg-surface lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1">
        <div class="flex flex-col gap-3 bg-emphasis px-6 py-6 text-fg-on-emphasis lg:justify-between lg:px-12 lg:py-12">
            <div>
                <RouterLink
                    :to="{ name: 'home' }"
                    class="inline-flex rounded-field focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg-on-emphasis"
                >
                    <AppWordmark
                        size="lg"
                        tone="inverse"
                    />
                </RouterLink>
            </div>

            <p class="text-sm lg:hidden">
                {{ APP_TAGLINE }}
            </p>

            <div class="hidden lg:block">
                <p class="text-3xl font-bold leading-snug tracking-tight">
                    仕事を探す人と、<br>採用する企業をつなぐ<br>求人サイト
                </p>

                <ul class="mt-8 space-y-3">
                    <li
                        v-for="point in points"
                        :key="point"
                        class="flex items-start gap-3"
                    >
                        <svg
                            class="mt-1 size-4 shrink-0"
                            viewBox="0 0 20 20"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M4 10.5l4 4 8-9" />
                        </svg>
                        {{ point }}
                    </li>
                </ul>
            </div>

            <!-- 上の文字ロゴと下の紹介を上下に分けるための空き（lg 以上） -->
            <div class="hidden lg:block" />
        </div>

        <div class="grid items-start justify-items-center px-4 py-10 sm:px-6 lg:items-center">
            <div class="w-full max-w-sm">
                <h1
                    v-if="title"
                    class="mb-6 text-2xl font-bold tracking-tight text-fg-strong"
                >
                    {{ title }}
                </h1>

                <slot />

                <div
                    v-if="$slots.footer"
                    class="mt-8 border-t border-line pt-6 text-sm text-fg-muted"
                >
                    <slot name="footer" />
                </div>
            </div>
        </div>
    </div>
</template>
