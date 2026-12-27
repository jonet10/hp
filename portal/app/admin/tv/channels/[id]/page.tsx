import { ChannelForm } from '../channel-form'

export const dynamic = 'force-dynamic'

export default function AdminTvEditChannelPage({ params }: { params: { id: string } }) {
  return <ChannelForm mode="edit" channelId={params.id} />
}
