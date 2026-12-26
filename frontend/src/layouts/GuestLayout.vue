<script setup lang="ts">
import { computed } from 'vue';
import GuestCentered from '@/layouts/GuestCentered.vue';
import GuestSplit from '@/layouts/GuestSplit.vue';
import { useProto } from '@/proto/proto';

// guest の画面はどれも 1 つの form なので、画面の見出し（h1）は layout が route の meta.title から出す。
// form の外に置く案内や link は footer slot で渡す。
//
// 見本（M2.5b）: 骨組みを案で切り替える。a と c は中央寄せ型（GuestCentered）、b は左右分割型（GuestSplit）。
// c はロール別の案だが、login の前はロールが分からないので a と同じにする。
const { skeleton } = useProto();

const frame = computed(() => (skeleton.value === 'b' ? GuestSplit : GuestCentered));
</script>

<template>
    <component :is="frame">
        <slot />

        <template
            v-if="$slots.footer"
            #footer
        >
            <slot name="footer" />
        </template>
    </component>
</template>
