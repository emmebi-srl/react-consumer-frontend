import { useMemo } from 'react';
import Delete from '@mui/icons-material/Delete';
import { Alert, Button, Stack } from '@mui/material';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import DetailPageHeader from '~/components/Layout/DetailPageHeader';
import FormSaveBar from '~/components/Layout/FormSaveBar';
import PageContainer from '~/components/Layout/PageContainer';
import LoadingScreen from '~/components/Loading/LoadingScreen';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useDeleteSupplier, useSupplierById, useUpdateSupplier } from '~/proxies/aries-proxy/suppliers';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import SupplierBanksCard from '../components/SupplierBanksCard';
import SupplierBrandsCard from '../components/SupplierBrandsCard';
import SupplierContactsCard from '../components/SupplierContactsCard';
import SupplierDestinationsCard from '../components/SupplierDestinationsCard';
import SupplierNotesCard from '../components/SupplierNotesCard';
import SupplierStatusChip from '../components/SupplierStatusChip';
import SupplierFormFields from '../form/SupplierFormFields';
import { buildSupplierSaveRequest, getSupplierFormValues, SupplierFormValues } from '../form/supplierFormValues';

const SupplierDetailView = () => {
  const supplierId = Number(useParams<{ supplierId: string }>().supplierId);
  const { data: supplier, isLoading, isError } = useSupplierById(supplierId);
  const { permission } = useModulePermission(AriesModule.Suppliers);
  const updateMutation = useUpdateSupplier();
  const deleteMutation = useDeleteSupplier();
  const modal = useModal();
  const snackbar = useSnackbar();
  const navigate = useNavigate();
  const canEdit = !!permission?.canEdit;

  // Reloaded after every change of the sub-tables too: the fields being edited are kept.
  const savedValues = useMemo(() => getSupplierFormValues(supplier), [supplier]);
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { dirtyFields, isDirty, isSubmitting },
  } = useForm<SupplierFormValues>({ values: savedValues, resetOptions: { keepDirtyValues: true } });

  const onSubmit = async (values: SupplierFormValues) => {
    try {
      const updated = await updateMutation.mutateAsync({
        id: supplierId,
        data: buildSupplierSaveRequest(values, (name) => !!dirtyFields[name]),
      });
      // What the server saved (trimmed texts, default code) becomes the new starting point.
      reset(getSupplierFormValues(updated));
      snackbar.success('Fornitore salvato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il fornitore'));
    }
  };

  const remove = async () => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina fornitore',
        text: `Eliminare il fornitore "${supplier?.companyName ?? supplierId}"?`,
        alertText:
          "Vengono eliminati anche contatti, destinazioni, banche, marche, note e listini. L'operazione non può essere annullata.",
        alertSeverity: 'error',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await deleteMutation.mutateAsync(supplierId);
      snackbar.success('Fornitore eliminato');
      navigate(RouteConfig.SupplierList.buildLink(), { replace: true });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il fornitore'));
    }
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <PageContainer>
      <Stack spacing={3}>
        <DetailPageHeader
          backTo={RouteConfig.SupplierList.buildLink()}
          title={supplier?.companyName ?? `Fornitore #${supplierId}`}
          badges={supplier ? <SupplierStatusChip supplier={supplier} /> : null}
          actions={
            supplier && permission?.canDelete ? (
              <Button
                variant="outlined"
                color="error"
                startIcon={<Delete />}
                disabled={deleteMutation.isPending}
                onClick={() => void remove()}
              >
                Elimina
              </Button>
            ) : null
          }
        />
        {!supplier && (
          <Alert severity={isError ? 'error' : 'warning'}>
            {isError ? 'Non è stato possibile caricare il fornitore.' : 'Fornitore non trovato.'}
          </Alert>
        )}
        {supplier && (
          <Stack component="form" noValidate onSubmit={handleSubmit(onSubmit)} spacing={2}>
            <SupplierFormFields
              mode="edit"
              control={control}
              dirtyFields={dirtyFields}
              setValue={setValue}
              supplier={supplier}
              disabled={!canEdit}
            />
            <SupplierDestinationsCard supplier={supplier} canEdit={canEdit} />
            <SupplierContactsCard supplier={supplier} canEdit={canEdit} />
            <SupplierBanksCard supplier={supplier} canEdit={canEdit} />
            <SupplierBrandsCard supplier={supplier} canEdit={canEdit} />
            <SupplierNotesCard supplier={supplier} canEdit={canEdit} />
            {isDirty && canEdit && (
              <FormSaveBar
                saving={isSubmitting || updateMutation.isPending}
                cancelLabel="Annulla modifiche"
                submitLabel="Salva modifiche"
                onCancel={() => reset(savedValues)}
              />
            )}
          </Stack>
        )}
      </Stack>
    </PageContainer>
  );
};

export default SupplierDetailView;
