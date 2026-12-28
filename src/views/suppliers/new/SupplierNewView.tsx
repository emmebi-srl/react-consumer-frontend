import { useEffect } from 'react';
import { Stack } from '@mui/material';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import FormSaveBar from '~/components/Layout/FormSaveBar';
import PageContainer from '~/components/Layout/PageContainer';
import useSnackbar from '~/hooks/useSnackbar';
import { useCreateSupplier, useSupplierLookups } from '~/proxies/aries-proxy/suppliers';
import { RouteConfig } from '~/routes/routeConfig';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import SupplierFormFields from '../form/SupplierFormFields';
import { buildSupplierSaveRequest, getSupplierFormValues, SupplierFormValues } from '../form/supplierFormValues';

// Same defaults the Delphi client preselects on a new supplier.
const DEFAULT_STATUS_NAME = 'ATTIVO';
const DEFAULT_TYPE_ID = 1;
const DEFAULT_RELATIONSHIP_TYPE_ID = 1;

const SupplierNewView = () => {
  const navigate = useNavigate();
  const snackbar = useSnackbar();
  const createMutation = useCreateSupplier();
  const { data: lookups } = useSupplierLookups();
  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { dirtyFields, isSubmitting },
  } = useForm<SupplierFormValues>({ defaultValues: getSupplierFormValues() });

  useEffect(() => {
    if (!lookups) return;
    const setDefault = (
      name: 'statusId' | 'supplierTypeId' | 'relationshipTypeId' | 'vatId',
      id: string | number | undefined,
    ) => {
      if (id !== undefined && getValues(name) === '') setValue(name, id);
    };
    setDefault('statusId', lookups.statuses.find((status) => status.name?.toUpperCase() === DEFAULT_STATUS_NAME)?.id);
    setDefault('supplierTypeId', lookups.types.find((type) => type.id === DEFAULT_TYPE_ID)?.id);
    setDefault(
      'relationshipTypeId',
      lookups.relationshipTypes.find((type) => type.id === DEFAULT_RELATIONSHIP_TYPE_ID)?.id,
    );
    setDefault('vatId', lookups.vatTypes.find((vatType) => vatType.isDefault)?.id);
  }, [lookups, getValues, setValue]);

  const onSubmit = async (values: SupplierFormValues) => {
    try {
      const created = await createMutation.mutateAsync(buildSupplierSaveRequest(values, () => true));
      snackbar.success('Fornitore creato');
      navigate(
        created
          ? RouteConfig.SupplierDetail.buildLink({ supplierId: String(created.id) })
          : RouteConfig.SupplierList.buildLink(),
        { replace: true },
      );
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare il fornitore'));
    }
  };

  return (
    <PageContainer>
      <Stack component="form" noValidate onSubmit={handleSubmit(onSubmit)} spacing={3} sx={{ pb: 10 }}>
        <DetailPageHeader backTo={RouteConfig.SupplierList.buildLink()} title="Nuovo fornitore" />
        <SupplierFormFields mode="create" control={control} dirtyFields={dirtyFields} setValue={setValue} />
        <FormSaveBar
          saving={isSubmitting || createMutation.isPending}
          cancelLabel="Annulla"
          submitLabel="Crea fornitore"
          onCancel={() => navigate(RouteConfig.SupplierList.buildLink())}
        />
      </Stack>
    </PageContainer>
  );
};

export default SupplierNewView;
