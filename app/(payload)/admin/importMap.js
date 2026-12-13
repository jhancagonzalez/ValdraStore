import { CollectionGuide as CollectionGuide_fdd1868ded4fcd68f1c77dd632cd4fb6 } from '@/components/admin/guide/CollectionGuide'
import { RoleChangeField as RoleChangeField_71071bea5df950754a9ab700e42044a1 } from '@/components/admin/role-change/RoleChangeField'
import { DesignAvailabilityCell as DesignAvailabilityCell_cff0aa2d49dbc53231620210fc712330 } from '@/components/admin/designs/DesignAvailabilityCell'
import { ApprovedDesignPreview as ApprovedDesignPreview_2896791b76049fff8c86723617255350 } from '@/components/admin/designs/ApprovedDesignPreview'
import { OrderGuide as OrderGuide_0a048d74779e56c2ecbf8cf1225118e6 } from '@/components/admin/orders/OrderGuide'
import { StatusNotificationField as StatusNotificationField_e403eabd3ce7af885606a74ffad4572c } from '@/components/admin/orders/StatusNotificationField'
import { VariantOptionsSelector as VariantOptionsSelector_b91672ccd6e8b071c11142ab941fedfb } from '@payloadcms/plugin-ecommerce/rsc'
import { PriceCell as PriceCell_e27bf7b8cc50640dcdd584767b8eac3c } from '@payloadcms/plugin-ecommerce/client'
import { PriceInput as PriceInput_b91672ccd6e8b071c11142ab941fedfb } from '@payloadcms/plugin-ecommerce/rsc'
import { AdminWelcome as AdminWelcome_c7636594564a05747d989b3645b9c9b9 } from '@/components/admin/dashboard/AdminWelcome'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'

/** @type import('payload').ImportMap */
export const importMap = {
  "@/components/admin/guide/CollectionGuide#CollectionGuide": CollectionGuide_fdd1868ded4fcd68f1c77dd632cd4fb6,
  "@/components/admin/role-change/RoleChangeField#RoleChangeField": RoleChangeField_71071bea5df950754a9ab700e42044a1,
  "@/components/admin/designs/DesignAvailabilityCell#DesignAvailabilityCell": DesignAvailabilityCell_cff0aa2d49dbc53231620210fc712330,
  "@/components/admin/designs/ApprovedDesignPreview#ApprovedDesignPreview": ApprovedDesignPreview_2896791b76049fff8c86723617255350,
  "@/components/admin/orders/OrderGuide#OrderGuide": OrderGuide_0a048d74779e56c2ecbf8cf1225118e6,
  "@/components/admin/orders/StatusNotificationField#StatusNotificationField": StatusNotificationField_e403eabd3ce7af885606a74ffad4572c,
  "@payloadcms/plugin-ecommerce/rsc#VariantOptionsSelector": VariantOptionsSelector_b91672ccd6e8b071c11142ab941fedfb,
  "@payloadcms/plugin-ecommerce/client#PriceCell": PriceCell_e27bf7b8cc50640dcdd584767b8eac3c,
  "@payloadcms/plugin-ecommerce/rsc#PriceInput": PriceInput_b91672ccd6e8b071c11142ab941fedfb,
  "@/components/admin/dashboard/AdminWelcome#AdminWelcome": AdminWelcome_c7636594564a05747d989b3645b9c9b9,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1
}
