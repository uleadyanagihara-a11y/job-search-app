<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppWordmark from '@/components/AppWordmark.vue';
import { APP_TAGLINE } from '@/constants/app';

// 案 A の guest の画面: 中央寄せ型。文字ロゴとひとことの説明を上に置き、その下の card に見出し（h1）と form を入れる。
const route = useRoute();
const title = computed(() => route.meta.title);
</script>

<template>
    <div class="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
        <div class="w-full max-w-md">
            <div class="text-center">
                <RouterLink
                    :to="{ name: 'home' }"
                    class="inline-flex rounded-field focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg-strong"
                >
                    <AppWordmark size="lg" />
                </RouterLink>

                <p class="mt-3 text-sm text-fg-muted">
                    {{ APP_TAGLINE }}
                </p>
            </div>

            <!-- 余白は card-body ではなく自前で付ける（card-body は中身を flex で縦に並べ、ボタンが横幅いっぱいに伸びる） -->
            <div class="card mt-8 bg-surface shadow-sm">
                <div class="p-6 sm:p-8">
                    <h1
                        v-if="title"
                        class="mb-6 text-xl font-bold tracking-tight text-fg-strong"
                    >
                        {{ title }}
                    </h1>

                    <slot />
                </div>
            </div>

            <div
                v-if="$slots.footer"
                class="mt-6 text-center text-sm text-fg-muted"
            >
                <slot name="footer" />
            </div>
        </div>
    </div>
</template>
