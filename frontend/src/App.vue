<script setup lang="ts">
import AlertMessage from '@/components/AlertMessage.vue';
import TextLink from '@/components/TextLink.vue';
import ProtoPanel from '@/proto/ProtoPanel.vue';
import { useProto } from '@/proto/proto';
import { useAuthStore } from '@/stores/auth';

// navigation と logout は各 view が使う layout（AuthenticatedLayout / GuestLayout）が持つ。
const auth = useAuthStore();
// 見本（M2.5b）の切り替えの操作盤。試作専用。
const { panelVisible } = useProto();

function reload(): void {
    window.location.reload();
}
</script>

<template>
    <!-- 画面の上端に、端から端まで出す（角の丸みと左右・上の線を外す） -->
    <AlertMessage
        v-if="auth.loadError.value"
        class="rounded-none border-x-0 border-t-0"
    >
        <span>
            ログイン状態を確認できませんでした。
            <TextLink
                class="ms-2"
                @click="reload"
            >
                再読み込み
            </TextLink>
        </span>
    </AlertMessage>

    <RouterView />

    <ProtoPanel v-if="panelVisible" />
</template>
