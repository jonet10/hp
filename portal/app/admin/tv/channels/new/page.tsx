import { ChannelForm } from '../channel-form'

export const dynamic = 'force-dynamic'

export default function AdminTvNewChannelPage({ searchParams }: { searchParams: { official?: string } }) {
  return <ChannelForm mode="create" initialOfficial={searchParams.official === '1'} />
}
