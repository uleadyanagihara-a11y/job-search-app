<script setup lang="ts">
// 画面の中の 1 区画。title を渡すと見出し（h2）と説明を付け、section の accessible name にする。
import { useId } from 'vue';
import SectionHeading from '@/components/SectionHeading.vue';

defineProps<{ title?: string; description?: string }>();

const headingId = useId();
</script>

<template>
    <!--
        携帯では画面の端まで広げるため、角の丸みを外す（card は常に角を丸める）。
        余白は card-body ではなく自前で付ける（card-body は中身を flex で縦に並べ、ボタンが横幅いっぱいに伸びる）。
    -->
    <section
        class="card bg-surface shadow-sm max-sm:rounded-none"
        :aria-labelledby="title ? headingId : undefined"
    >
        <div class="p-4 sm:p-6">
            <SectionHeading
                v-if="title"
                :title="title"
                :description="description"
                :heading-id="headingId"
                class="mb-6"
            />

            <slot />
        </div>
    </section>
</template>
