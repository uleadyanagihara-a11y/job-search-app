<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import ApplicationLogo from '@/components/ApplicationLogo.vue';

// guest の画面はどれも 1 つの form なので、画面の見出し（h1）は layout が route の meta.title から出す。
// form の外（カードの下）に置く案内や link は footer slot で渡す。
const route = useRoute();
const title = computed(() => route.meta.title);
</script>

<template>
    <div class="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
        <div class="w-full max-w-md">
            <div class="text-center">
                <RouterLink
                    :to="{ name: 'home' }"
                    aria-label="Job Search App"
                    class="mx-auto grid size-10 place-content-center rounded-box bg-emphasis text-fg-on-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg-strong"
                >
                    <ApplicationLogo class="size-6 fill-current" />
                </RouterLink>

                <h1
                    v-if="title"
                    class="mt-5 text-2xl font-semibold tracking-tight text-fg-strong"
                >
                    {{ title }}
                </h1>
            </div>

            <!-- 余白は card-body ではなく自前で付ける（card-body は中身を flex で縦に並べ、ボタンが横幅いっぱいに伸びる） -->
            <div class="card mt-8 bg-surface shadow-sm">
                <div class="p-6">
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
