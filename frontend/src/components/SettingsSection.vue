<script setup lang="ts">
import { useId } from 'vue';
import SectionHeading from '@/components/SectionHeading.vue';

// 設定の画面の 1 区画（DividedCard の中に並べる）。見出し（h2）を section の accessible name にする。
// 区画の幅が広ければ左に見出しと説明、右に内容を並べ、狭ければ縦に積む。
// 画面の幅ではなく区画の幅で切り替える（横に navigation がある骨組みでも、内容の幅に合わせて並びが決まる）。
defineProps<{ title: string; description?: string }>();

const headingId = useId();
</script>

<template>
    <section
        class="@container p-5 sm:p-8"
        :aria-labelledby="headingId"
    >
        <div class="grid gap-x-10 gap-y-6 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @4xl:grid-cols-[18rem_minmax(0,1fr)]">
            <SectionHeading
                :title="title"
                :description="description"
                :heading-id="headingId"
            />

            <div class="min-w-0 max-w-xl">
                <slot />
            </div>
        </div>
    </section>
</template>
